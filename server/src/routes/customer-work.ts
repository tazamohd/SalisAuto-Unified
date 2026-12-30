/** The customer's own view of work on their car (Phase 7, customer side).
 *
 *    GET  /customer-app/work                          the signed-in customer's open job cards
 *    GET  /customer-app/work/:id                      one of their jobs, followed stage by stage
 *    POST /customer-app/work/:id/approval-link        open the approval page for their own estimate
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
 *  link already exists on the customer's own estimate while the car is still
 *  being worked on (work found during the repair is a second estimate):
 *  the customer cannot reopen an estimate the workshop has not sent, or one
 *  that is already decided.
 *
 *  **Following one job** answers with what the workshop released and nothing
 *  else: photos only of findings an advisor released, stage times without the
 *  reason a stage was moved, and the branch's phone rather than a person's. The
 *  technician's name is not sent.
 *
 *  **The gate-pass code** is served only while the pass is `issued` and not
 *  expired. When there is none the card says why: waiting on payment when the
 *  garage's D-221 rule is on and an issued invoice is unpaid, otherwise waiting
 *  on the workshop. The pass and that reason come from
 *  `services/customer-gate-pass.ts`, shared with the portal's
 *  `GET /portal/customer/job-cards/:id/gate-pass`, so the two cannot disagree.
 *
 *  **Paying online** is `routes/customer-payments.ts`.
 *
 *  The rules live in `modules/customer-work/customer-work.service.ts` and the
 *  queries in `customer-work.repository.ts`; this file is the HTTP layer.
 */
import type { FastifyInstance } from 'fastify'
import {
  customerWorkParams,
  type CustomerApprovalLinkResponse,
  type CustomerWorkResponse,
  type CustomerWorkTracking,
} from '@salis/contract'
import type { Database } from '../db/client'
import { withTenant, type Principal } from '../db/tenant'
import { badRequest, forbidden } from '../http/errors'
import { NOT_LINKED_TO_CUSTOMER } from '../http/refusals'
import { metaOf, principalOf } from '../http/context'
import { requirePermission } from '../security/permissions'
import * as customerWork from '../modules/customer-work/customer-work.service'

export interface CustomerWorkDeps {
  db: Database
}

/** Where the app-relative approval page lives (`app/src/routes/index.tsx`). */
const APPROVAL_PAGE_PATH = '/estimate-approval'

function requireCustomer(principal: Principal): string {
  requirePermission(principal, 'portalcustomer', 'v')
  if (principal.scope !== 'self') {
    throw forbidden({
      en: "Work on a vehicle is shown to the customer who owns it and is not readable by staff.",
      ar: 'تُعرض أعمال المركبة هنا للعميل مالكها، ولا يمكن للموظفين الاطلاع عليها.',
    })
  }
  if (!principal.customerId) throw forbidden(NOT_LINKED_TO_CUSTOMER)
  return principal.customerId
}

export function registerCustomerWorkRoutes(app: FastifyInstance, deps: CustomerWorkDeps): void {
  app.get('/customer-app/work', async (request): Promise<CustomerWorkResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    return withTenant(deps.db, principal, (tx) => customerWork.workCards(tx, principal, customerId))
  })

  app.get('/customer-app/work/:id', async (request): Promise<CustomerWorkTracking> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    const params = customerWorkParams.safeParse(request.params)
    if (!params.success) throw badRequest('Invalid job card id.', 'id')
    return withTenant(deps.db, principal, (tx) => customerWork.trackJob(tx, principal, customerId, params.data.id))
  })

  app.post('/customer-app/work/:id/approval-link', async (request, reply): Promise<CustomerApprovalLinkResponse> => {
    const principal = principalOf(request)
    const customerId = requireCustomer(principal)
    const params = customerWorkParams.safeParse(request.params)
    if (!params.success) throw badRequest('Invalid job card id.', 'id')

    const issued = await withTenant(deps.db, principal, (tx) =>
      customerWork.reissueApprovalLink(tx, principal, customerId, params.data.id, metaOf(request)),
    )

    reply.code(201)
    return {
      path: `${APPROVAL_PAGE_PATH}?token=${encodeURIComponent(issued.token)}`,
      expiresAt: issued.expiresAt.toISOString(),
    }
  })
}
