/** The customer's own view of work on their car (Phase 7, customer side).
 *
 *    GET  /customer-app/work                          the signed-in customer's open job cards
 *    POST /customer-app/work/:id/approval-link        open the approval page for their own estimate
 *    POST /customer-app/invoices/:id/pay-online       refused — no payment provider exists
 *
 *  **Who may call.** `portalcustomer:v` *and* the `self` scope, the same gate
 *  the rest of `/customer-app` uses: a member of staff is refused with 403
 *  rather than served every customer's cards. Behind that gate RLS is the
 *  boundary — `job_cards`, `estimates`, `approval_links`, `gate_passes` and
 *  `invoices` each carry an `r_self` policy — and the `customer_id = …`
 *  predicates below are for the planner and for reading, never a replacement.
 *  A card, invoice or estimate that is another customer's is a 404, not a 403.
 *
 *  **Money.** The balance is `total − paid − credit applied`, floored at zero,
 *  computed here from the invoice's own columns. The browser adds nothing.
 *
 *  **The approval link.** Only the hash of a link's token is stored, so a
 *  stored link cannot be turned back into a URL. The card therefore shows that
 *  an open link exists, and the button asks this route for a fresh one, which
 *  supersedes the SMS link (`issueLink`). That is only allowed while an open
 *  link already exists on the customer's own estimate at the `estimate` stage:
 *  the customer cannot reopen an estimate the workshop has not sent, or one
 *  that is already decided.
 *
 *  **The gate-pass code** is served only while the pass is `issued` and not
 *  expired. When there is none the card says why: waiting on payment when the
 *  garage's D-221 rule is on and an issued invoice is unpaid, otherwise waiting
 *  on the workshop. The pass and that reason come from
 *  `services/customer-gate-pass.ts`, shared with the portal's
 *  `GET /portal/customer/job-cards/:id/gate-pass`, so the two cannot disagree.
 *
 *  **Paying online** is not a capability. There is no provider, so the route
 *  answers through the `OnlinePaymentProvider` port with an explicit refusal
 *  (docs/gov-access/online-payment.md, register row G-16).
 */
import { and, desc, eq, gt, inArray, isNull, ne, notInArray } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import {
  customerWorkParams,
  type CustomerApprovalLinkResponse,
  type CustomerWorkCard,
  type CustomerWorkInvoice,
  type CustomerWorkPickup,
  type CustomerWorkResponse,
} from '@salis/contract'
import { writeAudit } from '../audit/audit'
import type { Database } from '../db/client'
import { approvalLinks, estimates, invoices, jobCards } from '../db/schema'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, conflict, externalDependencyUnavailable, forbidden, notFound } from '../http/errors'
import { metaOf, principalOf } from '../http/context'
import { GovAccessNotConfigured } from '../gov/ports/document-verifier'
import { onlinePaymentProvider } from '../gov/ports/online-payment'
import { requirePermission } from '../security/permissions'
import { issueLink } from '../services/approval-link-service'
import { latestGatePasses, pickupOf } from '../services/customer-gate-pass'

export interface CustomerWorkDeps {
  db: Database
}

/** Invoice states the customer sees: issued documents only. A draft, a
 *  cancelled invoice or one still awaiting clearance is the workshop's. */
const HIDDEN_INVOICE_STATUSES = ['draft', 'cancelled', 'rejected', 'pending_clearance'] as const

/** Pickup is a question only from these stages on. */
const PICKUP_STAGES: readonly string[] = ['delivery', 'invoiced']

/** Where the app-relative approval page lives (`app/src/routes/index.tsx`). */
const APPROVAL_PAGE_PATH = '/estimate-approval'

function requireCustomer(principal: Principal): string {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden("Work on a vehicle is shown to the customer who owns it and is not readable by staff.")
  }
  if (!principal.customerId) throw forbidden('This account is not linked to a customer record.')
  return principal.customerId
}

function balanceOf(row: {
  totalHalalas: number
  paidHalalas: number
  creditAppliedHalalas: number
}): number {
  return Math.max(0, row.totalHalalas - row.paidHalalas - row.creditAppliedHalalas)
}

export function registerCustomerWorkRoutes(app: FastifyInstance, deps: CustomerWorkDeps): void {
  app.get('/customer-app/work', async (request): Promise<CustomerWorkResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)

    return withTenant(deps.db, principal, async (tx) => {
      const jobs = await tx
        .select({
          id: jobCards.id,
          code: jobCards.code,
          vehicleLabel: jobCards.vehicleLabel,
          stage: jobCards.stage,
        })
        .from(jobCards)
        .where(and(eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt), ne(jobCards.stage, 'closed')))
        .orderBy(desc(jobCards.createdAt))
        .limit(50)
      if (jobs.length === 0) return { cards: [] }
      const jobIds = jobs.map((job) => job.id)

      const openLinks = await tx
        .select({
          jobCardId: estimates.jobCardId,
          estimateId: estimates.id,
          estimateCode: estimates.code,
          expiresAt: approvalLinks.expiresAt,
        })
        .from(approvalLinks)
        .innerJoin(estimates, eq(estimates.id, approvalLinks.estimateId))
        .where(
          and(
            inArray(estimates.jobCardId, jobIds),
            eq(estimates.customerId, customerId),
            isNull(estimates.deletedAt),
            notInArray(estimates.status, ['approved', 'rejected']),
            isNull(approvalLinks.usedAt),
            isNull(approvalLinks.deletedAt),
            gt(approvalLinks.expiresAt, new Date()),
          ),
        )
        .orderBy(desc(approvalLinks.createdAt))

      const passes = await latestGatePasses(tx, jobIds)

      const invoiceRows = await tx
        .select({
          id: invoices.id,
          code: invoices.code,
          jobCardId: invoices.jobCardId,
          status: invoices.status,
          totalHalalas: invoices.totalHalalas,
          paidHalalas: invoices.paidHalalas,
          creditAppliedHalalas: invoices.creditAppliedHalalas,
        })
        .from(invoices)
        .where(
          and(
            inArray(invoices.jobCardId, jobIds),
            eq(invoices.customerId, customerId),
            isNull(invoices.deletedAt),
            notInArray(invoices.status, [...HIDDEN_INVOICE_STATUSES]),
          ),
        )
        .orderBy(desc(invoices.createdAt))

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
    })
  })

  app.post('/customer-app/work/:id/approval-link', async (request, reply): Promise<CustomerApprovalLinkResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    const params = customerWorkParams.safeParse(request.params)
    if (!params.success) throw badRequest('Invalid job card id.', 'id')

    const issued = await withTenant(deps.db, principal, async (tx) => {
      const [job] = await tx
        .select({ id: jobCards.id, stage: jobCards.stage })
        .from(jobCards)
        .where(and(eq(jobCards.id, params.data.id), eq(jobCards.customerId, customerId), isNull(jobCards.deletedAt)))
        .limit(1)
      if (!job) throw notFound('Job card')
      if (job.stage !== 'estimate') throw conflict('This job is not waiting for an estimate approval.')

      const [open] = await tx
        .select({ estimateId: estimates.id })
        .from(approvalLinks)
        .innerJoin(estimates, eq(estimates.id, approvalLinks.estimateId))
        .where(
          and(
            eq(estimates.jobCardId, job.id),
            eq(estimates.customerId, customerId),
            isNull(estimates.deletedAt),
            notInArray(estimates.status, ['approved', 'rejected']),
            isNull(approvalLinks.usedAt),
            isNull(approvalLinks.deletedAt),
            gt(approvalLinks.expiresAt, new Date()),
          ),
        )
        .orderBy(desc(approvalLinks.createdAt))
        .limit(1)
      if (!open) throw conflict('There is no estimate waiting for your approval on this job.')

      const link = await issueLink(tx, principal, open.estimateId)
      await writeAudit(tx, {
        actor: principal,
        action: 'issue',
        entity: 'approval_link',
        entityId: link.id,
        after: { estimateId: open.estimateId, estimateVersion: link.estimateVersion, source: 'customer_app' },
        ...metaOf(request),
      })
      return link
    })

    reply.code(201)
    return {
      path: `${APPROVAL_PAGE_PATH}?token=${encodeURIComponent(issued.token)}`,
      expiresAt: issued.expiresAt.toISOString(),
    }
  })

  app.post('/customer-app/invoices/:id/pay-online', async (request) => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    const params = customerWorkParams.safeParse(request.params)
    if (!params.success) throw badRequest('Invalid invoice id.', 'id')

    const invoice = await withTenant(deps.db, principal, async (tx) => {
      const [row] = await tx
        .select({
          id: invoices.id,
          code: invoices.code,
          totalHalalas: invoices.totalHalalas,
          paidHalalas: invoices.paidHalalas,
          creditAppliedHalalas: invoices.creditAppliedHalalas,
        })
        .from(invoices)
        .where(
          and(
            eq(invoices.id, params.data.id),
            eq(invoices.customerId, customerId),
            isNull(invoices.deletedAt),
            notInArray(invoices.status, [...HIDDEN_INVOICE_STATUSES]),
          ),
        )
        .limit(1)
      return row
    })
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
  })
}
