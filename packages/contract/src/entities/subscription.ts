/** Subscription requests: a tenant's own upgrade/downgrade filings against
 *  its plan.
 *
 *  There is no plan catalogue anywhere in this schema — no price list, no
 *  per-plan seat or storage limit. `organizations.plan` is a free string the
 *  tenant is simply "on", and `subscription_requests` records a request to
 *  move it to a different one: `fromPlan`/`toPlan` name the two strings,
 *  `direction` is the requester's own characterization of the move (there is
 *  no plan ranking to derive it from), and `reason` is free text. The server
 *  fills `fromPlan` from the organization's current plan; only `toPlan`,
 *  `direction` and `reason` come from the client.
 */
import { z } from 'zod'
import { nonEmpty } from '../primitives'

export const subscriptionRequestDirection = z.enum(['upgrade', 'downgrade'])
export type SubscriptionRequestDirection = z.infer<typeof subscriptionRequestDirection>

export const subscriptionRequestStatus = z.enum(['pending', 'approved', 'rejected'])
export type SubscriptionRequestStatus = z.infer<typeof subscriptionRequestStatus>

export const subscriptionRequestCreate = z.object({
  toPlan: nonEmpty.max(40),
  direction: subscriptionRequestDirection,
  reason: z.string().max(2000).optional(),
})
export type SubscriptionRequestCreate = z.infer<typeof subscriptionRequestCreate>
